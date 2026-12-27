import unittest
from io import BytesIO
from unittest.mock import patch

from fastapi import HTTPException
from pydantic import ValidationError
from PIL import Image
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session

from app.api.v1 import yuque as routes
from app.core.config import get_settings
from app.db.base import Base
from app.models.admin_system import YuqueConnection
from app.models.post import Post
from app.models.user import User
from app.services import yuque_service as yuque
from app.services.file_storage_config_service import decrypt_secret
from app.services.image_service import process_upload_image


class YuqueTests(unittest.TestCase):
    def test_browser_status_checks_only_import_identifiers(self):
        slug = "yuque-web-" + "1" * 64
        missing = "yuque-web-" + "2" * 64
        engine = create_engine("sqlite://")
        Base.metadata.create_all(engine)
        with Session(engine) as db:
            user = User(id=1, username="editor", password_hash="unused")
            db.add_all([user, Post(title="Existing", slug=slug, content="old", status="draft")])
            db.commit()
            payload = routes.BrowserStatusInput(slugs=[missing, slug, slug])
            self.assertEqual(routes.browser_status(payload, user, db)["data"], [slug])
        for invalid in [["other-post"], ["yuque-web-123"], [slug] * 501]:
            with self.assertRaises(ValidationError):
                routes.BrowserStatusInput(slugs=invalid)

    def test_reject_non_yuque_targets_before_network(self):
        with patch.object(yuque, "HTTPSConnection") as client:
            for url in (
                "http://cdn.nlark.com/1", "https://cdn.nlark.com.example.org/1",
                "https://cdn.nlark.com@localhost/1", "https://cdn.nlark.com:8000/1",
                "file:///1", "https://127.0.0.1/1", "https://[invalid",
            ):
                with self.subTest(url=url), self.assertRaises(HTTPException):
                    yuque.download_image(url)
            client.assert_not_called()
        for name in ("../doc", "group/../other", "https://example.com/u/repo", "a/b?other"):
            with self.subTest(name=name), self.assertRaises(HTTPException):
                yuque.parse_namespace(name)

    @patch.object(yuque, "HTTPSConnection")
    def test_cdn_is_separate_from_api_and_does_not_redirect(self, client):
        connection = client.return_value
        response = connection.getresponse.return_value
        url = "https://cdn.nlark.com/yuque/1.png?key=demo#height=20"
        response.status = 302
        with self.assertRaises(HTTPException):
            yuque.download_image(url)
        client.assert_called_once_with("cdn.nlark.com", timeout=8)
        response.status = 200
        response.read.return_value = b"<html>Sign in</html>"
        with self.assertRaises(HTTPException):
            yuque.download_image(url)
        for fmt in ("PNG", "JPEG", "WEBP"):
            data = BytesIO()
            Image.new("RGB", (12, 24)).save(data, format=fmt)
            response.read.return_value = data.getvalue()
            file = yuque.download_image(url)
            image = process_upload_image(file, "article_image")
            self.assertEqual((image.width, image.height), (12, 24))
            self.assertEqual(file.content_type, "image/" + fmt.lower())
        args, kwargs = connection.request.call_args
        self.assertEqual(args, ("GET", "/yuque/1.png?key=demo"))
        self.assertNotIn("X-Auth-Token", kwargs["headers"])
        self.assertEqual(kwargs["headers"]["Referer"], "https://www.yuque.com/")
        response.read.assert_called_with(10 * 1024 * 1024 + 1)

    @patch.object(yuque, "_read")
    def test_preview_not_fetched_on_connect_and_connection_is_private(self, read):
        engine = create_engine("sqlite://")
        Base.metadata.create_all(engine)
        with Session(engine) as db, patch.object(get_settings(), "SECRET_KEY", "test-key-not-a-deployment-key"):
            user = User(id=1, username="editor", password_hash="unused")
            db.add_all([user, Post(title="Existing", slug="yuque-1", content="old", status="draft")])
            db.commit()
            read.return_value = b'{"data":[{"id":1,"title":"Hello","body":"private"}]}'
            payload = routes.ConnectionInput(namespace="https://www.yuque.com/team/book/", token="test-token")
            data = routes.connect(payload, user, db)["data"]
            read.assert_called_once()
            self.assertEqual(data["items"], [{"id": 1, "title": "Hello", "imported": True}])
            self.assertNotIn("test-token", str(data))
            stored = db.get(YuqueConnection, 1).token_encrypted
            self.assertNotIn("test-token", stored)
            self.assertEqual(decrypt_secret(stored), "test-token")
            self.assertFalse(routes.titles(User(id=2), db, 0)["data"]["items"])
            read.return_value = b'{"data":{"id":1,"body":"## Example"}}'
            result = routes.preview(user, db, 1)["data"]
            self.assertEqual(result, {"content": "## Example", "html": False})
            host, path, headers, _ = read.call_args.args
            self.assertEqual((host, path), ("www.yuque.com", "/api/v2/repos/team/book/docs/1?raw=1"))
            self.assertEqual(headers["X-Auth-Token"], "test-token")
            self.assertEqual(db.scalars(select(Post)).one().content, "old")
            routes.disconnect(user, db)
            self.assertIsNone(db.get(YuqueConnection, 1))

    @patch.object(yuque, "_get_docs")
    def test_only_titles_returned_with_pagination(self, get_docs):
        get_docs.return_value = [{"id": i, "title": str(i), "body_html": "private"} for i in range(21)]
        items, more = yuque.list_titles("team/book", "token", 20)
        self.assertTrue(more)
        self.assertEqual(len(items), 20)
        self.assertEqual(items[-1], {"id": 19, "title": "19"})
        get_docs.assert_called_once_with("team/book", "token", "?offset=20&limit=21")
        get_docs.return_value = {"id": 7, "body_html": "<p>Hi</p>"}
        self.assertEqual(yuque.get_document("team/book", "token", 7), {"content": "<p>Hi</p>", "html": True})
