from unittest.mock import patch

from backend.app.db.database import Base, init_db


def test_init_db_creates_all_tables():
    with patch.object(Base.metadata, "create_all") as mock_create_all:
        init_db()

    mock_create_all.assert_called_once()
