import pytest
import json
from fastapi.testclient import TestClient
from main import app
from db import get_db, init_db
import tempfile
from pathlib import Path
import sqlite3

# Test client
client = TestClient(app)

# Test database setup
@pytest.fixture
def test_db():
    """Create a temporary test database."""
    with tempfile.NamedTemporaryFile(delete=False, suffix=".db") as f:
        db_path = Path(f.name)

    conn = sqlite3.connect(str(db_path))
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    init_db(conn)
    conn.close()

    yield db_path

    db_path.unlink()


@pytest.fixture
def auth_user(test_db):
    """Create a test user and return auth cookies."""
    # Override the database path for testing
    import db
    original_path = db.DB_PATH
    db.DB_PATH = test_db

    # Register user
    response = client.post("/api/register", json={
        "username": "testuser",
        "password": "password123"
    })
    assert response.status_code == 201

    # Login
    response = client.post("/api/login", json={
        "username": "testuser",
        "password": "password123"
    })
    assert response.status_code == 200

    cookies = response.cookies

    yield cookies

    # Cleanup
    db.DB_PATH = original_path


class TestAuthentication:
    """Test authentication endpoints."""

    def test_register_success(self, test_db):
        """Test successful user registration."""
        import db
        original_path = db.DB_PATH
        db.DB_PATH = test_db

        response = client.post("/api/register", json={
            "username": "newuser",
            "password": "password123"
        })

        assert response.status_code == 201
        data = response.json()
        assert data["username"] == "newuser"

        db.DB_PATH = original_path

    def test_register_duplicate_username(self, auth_user, test_db):
        """Test registration with duplicate username."""
        import db
        db.DB_PATH = test_db

        response = client.post("/api/register", json={
            "username": "testuser",
            "password": "different"
        })

        assert response.status_code == 409
        assert "already taken" in response.json()["detail"]

    def test_register_short_password(self, test_db):
        """Test registration with short password."""
        import db
        db.DB_PATH = test_db

        response = client.post("/api/register", json={
            "username": "newuser",
            "password": "abc"
        })

        assert response.status_code == 400

    def test_login_success(self, test_db):
        """Test successful login."""
        import db
        db.DB_PATH = test_db

        # Register first
        client.post("/api/register", json={
            "username": "loginuser",
            "password": "password123"
        })

        # Login
        response = client.post("/api/login", json={
            "username": "loginuser",
            "password": "password123"
        })

        assert response.status_code == 200
        assert "session_id" in response.cookies

    def test_login_wrong_password(self, auth_user, test_db):
        """Test login with wrong password."""
        import db
        db.DB_PATH = test_db

        response = client.post("/api/login", json={
            "username": "testuser",
            "password": "wrongpassword"
        })

        assert response.status_code == 401

    def test_me_authenticated(self, auth_user, test_db):
        """Test /api/me with authentication."""
        import db
        db.DB_PATH = test_db

        response = client.get("/api/me", cookies=auth_user)

        assert response.status_code == 200
        data = response.json()
        assert data["username"] == "testuser"

    def test_me_unauthenticated(self, test_db):
        """Test /api/me without authentication."""
        import db
        db.DB_PATH = test_db

        response = client.get("/api/me")

        assert response.status_code == 401

    def test_logout(self, auth_user, test_db):
        """Test logout."""
        import db
        db.DB_PATH = test_db

        response = client.post("/api/logout", cookies=auth_user)

        assert response.status_code == 200


class TestBoards:
    """Test board management endpoints."""

    def test_list_boards(self, auth_user, test_db):
        """Test listing user boards."""
        import db
        db.DB_PATH = test_db

        response = client.get("/api/boards", cookies=auth_user)

        assert response.status_code == 200
        data = response.json()
        assert "boards" in data
        assert len(data["boards"]) >= 1  # Default board from registration

    def test_create_board(self, auth_user, test_db):
        """Test creating a new board."""
        import db
        db.DB_PATH = test_db

        response = client.post("/api/boards", json={
            "title": "New Board",
            "description": "Test board",
            "seed": False
        }, cookies=auth_user)

        assert response.status_code == 201
        data = response.json()
        assert data["title"] == "New Board"
        assert "id" in data

    def test_create_board_with_seed(self, auth_user, test_db):
        """Test creating a board with seed data."""
        import db
        db.DB_PATH = test_db

        response = client.post("/api/boards", json={
            "title": "Seeded Board",
            "description": "",
            "seed": True
        }, cookies=auth_user)

        assert response.status_code == 201
        board_id = response.json()["id"]

        # Verify board has columns and cards
        response = client.get(f"/api/boards/{board_id}", cookies=auth_user)
        assert response.status_code == 200
        data = response.json()
        assert len(data["columns"]) == 5  # Default columns

    def test_get_board(self, auth_user, test_db):
        """Test getting board details."""
        import db
        db.DB_PATH = test_db

        # Get first board
        boards_response = client.get("/api/boards", cookies=auth_user)
        board_id = boards_response.json()["boards"][0]["id"]

        response = client.get(f"/api/boards/{board_id}", cookies=auth_user)

        assert response.status_code == 200
        data = response.json()
        assert "board" in data
        assert "columns" in data

    def test_update_board(self, auth_user, test_db):
        """Test updating board metadata."""
        import db
        db.DB_PATH = test_db

        # Get first board
        boards_response = client.get("/api/boards", cookies=auth_user)
        board_id = boards_response.json()["boards"][0]["id"]

        response = client.put(f"/api/boards/{board_id}", json={
            "title": "Updated Title",
            "description": "Updated description"
        }, cookies=auth_user)

        assert response.status_code == 200

    def test_delete_board(self, auth_user, test_db):
        """Test deleting (archiving) a board."""
        import db
        db.DB_PATH = test_db

        # Create a new board
        create_response = client.post("/api/boards", json={
            "title": "To Delete",
            "description": "",
            "seed": False
        }, cookies=auth_user)
        board_id = create_response.json()["id"]

        # Delete it
        response = client.delete(f"/api/boards/{board_id}", cookies=auth_user)

        assert response.status_code == 200


class TestCards:
    """Test card endpoints."""

    def test_create_card(self, auth_user, test_db):
        """Test creating a new card."""
        import db
        db.DB_PATH = test_db

        # Get first board and column
        board_response = client.get("/api/board", cookies=auth_user)
        column_id = board_response.json()["columns"][0]["id"]

        response = client.post("/api/cards", json={
            "column_id": column_id,
            "title": "Test Card",
            "details": "Test details",
            "priority": "high",
            "due_date": "2026-03-15"
        }, cookies=auth_user)

        assert response.status_code == 200
        data = response.json()
        assert data["title"] == "Test Card"
        assert data["priority"] == "high"

    def test_update_card(self, auth_user, test_db):
        """Test updating a card."""
        import db
        db.DB_PATH = test_db

        # Get first card
        board_response = client.get("/api/board", cookies=auth_user)
        card_id = board_response.json()["columns"][0]["cards"][0]["id"]

        response = client.put(f"/api/cards/{card_id}", json={
            "title": "Updated Title",
            "priority": "urgent"
        }, cookies=auth_user)

        assert response.status_code == 200

    def test_delete_card(self, auth_user, test_db):
        """Test deleting a card."""
        import db
        db.DB_PATH = test_db

        # Create a card first
        board_response = client.get("/api/board", cookies=auth_user)
        column_id = board_response.json()["columns"][0]["id"]

        create_response = client.post("/api/cards", json={
            "column_id": column_id,
            "title": "To Delete",
            "details": ""
        }, cookies=auth_user)
        card_id = create_response.json()["id"]

        # Delete it
        response = client.delete(f"/api/cards/{card_id}", cookies=auth_user)

        assert response.status_code == 200

    def test_move_card(self, auth_user, test_db):
        """Test moving a card."""
        import db
        db.DB_PATH = test_db

        # Get board structure
        board_response = client.get("/api/board", cookies=auth_user)
        columns = board_response.json()["columns"]
        card_id = columns[0]["cards"][0]["id"]
        target_column_id = columns[1]["id"]

        response = client.patch("/api/cards/move", json={
            "card_id": card_id,
            "target_column_id": target_column_id,
            "target_position": 0
        }, cookies=auth_user)

        assert response.status_code == 200


class TestComments:
    """Test comment endpoints."""

    def test_create_comment(self, auth_user, test_db):
        """Test creating a comment."""
        import db
        db.DB_PATH = test_db

        # Get first card
        board_response = client.get("/api/board", cookies=auth_user)
        card_id = board_response.json()["columns"][0]["cards"][0]["id"]

        response = client.post(f"/api/cards/{card_id}/comments", json={
            "content": "Test comment"
        }, cookies=auth_user)

        assert response.status_code == 201
        data = response.json()
        assert data["content"] == "Test comment"

    def test_list_comments(self, auth_user, test_db):
        """Test listing comments."""
        import db
        db.DB_PATH = test_db

        # Get first card
        board_response = client.get("/api/board", cookies=auth_user)
        card_id = board_response.json()["columns"][0]["cards"][0]["id"]

        # Create a comment
        client.post(f"/api/cards/{card_id}/comments", json={
            "content": "Test comment"
        }, cookies=auth_user)

        # List comments
        response = client.get(f"/api/cards/{card_id}/comments", cookies=auth_user)

        assert response.status_code == 200
        data = response.json()
        assert len(data["comments"]) >= 1

    def test_update_comment(self, auth_user, test_db):
        """Test updating a comment."""
        import db
        db.DB_PATH = test_db

        # Get first card
        board_response = client.get("/api/board", cookies=auth_user)
        card_id = board_response.json()["columns"][0]["cards"][0]["id"]

        # Create a comment
        create_response = client.post(f"/api/cards/{card_id}/comments", json={
            "content": "Original"
        }, cookies=auth_user)
        comment_id = create_response.json()["id"]

        # Update it
        response = client.put(f"/api/comments/{comment_id}", json={
            "content": "Updated"
        }, cookies=auth_user)

        assert response.status_code == 200

    def test_delete_comment(self, auth_user, test_db):
        """Test deleting a comment."""
        import db
        db.DB_PATH = test_db

        # Get first card
        board_response = client.get("/api/board", cookies=auth_user)
        card_id = board_response.json()["columns"][0]["cards"][0]["id"]

        # Create a comment
        create_response = client.post(f"/api/cards/{card_id}/comments", json={
            "content": "To delete"
        }, cookies=auth_user)
        comment_id = create_response.json()["id"]

        # Delete it
        response = client.delete(f"/api/comments/{comment_id}", cookies=auth_user)

        assert response.status_code == 200


class TestAuthorization:
    """Test authorization and access control."""

    def test_cannot_access_other_user_board(self, test_db):
        """Test that users cannot access other users' boards."""
        import db
        db.DB_PATH = test_db

        # Create user1
        client.post("/api/register", json={"username": "user1", "password": "pass123"})
        login1 = client.post("/api/login", json={"username": "user1", "password": "pass123"})
        cookies1 = login1.cookies

        # Create user2
        client.post("/api/register", json={"username": "user2", "password": "pass123"})
        login2 = client.post("/api/login", json={"username": "user2", "password": "pass123"})
        cookies2 = login2.cookies

        # Get user1's board
        boards1 = client.get("/api/boards", cookies=cookies1).json()
        board1_id = boards1["boards"][0]["id"]

        # Try to access with user2
        response = client.get(f"/api/boards/{board1_id}", cookies=cookies2)

        assert response.status_code == 403
