from flask import Flask, redirect, render_template, url_for, request, jsonify
from sqlalchemy import select, func, or_
from datetime import datetime, timedelta
from functools import wraps
from db import engine
from model import metadata, users, analysis_history
import bcrypt
import jwt
import os

app = Flask(__name__)

# ── Security config ────────────────────────────────────────────────
SECRET_KEY = os.getenv("SECRET_KEY", "123456789987654324100000587489789mhasvyugwqefvyuewguyk")

# Ensure tables exist
metadata.create_all(engine)

# ── Auth decorator ─────────────────────────────────────────────────
def require_auth(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        token = request.headers.get("Authorization", "").replace("Bearer ", "")
        if not token:
            return jsonify({"error": "Missing token."}), 401
        try:
            payload = jwt.decode(token, SECRET_KEY, algorithms=["HS256"])
            request.user = payload
        except jwt.ExpiredSignatureError:
            return jsonify({"error": "Token expired."}), 401
        except jwt.InvalidTokenError:
            return jsonify({"error": "Invalid token."}), 401
        return f(*args, **kwargs)
    return decorated

# ── Page Routes ────────────────────────────────────────────────────
@app.route("/")
def home():
    return redirect(url_for("login_page"))

@app.route("/login")
def login_page():
    return render_template("index.html")

@app.route("/register")
def register_page():
    return render_template("register.html")

@app.route("/analysis")
def analysis_page():
    return render_template("analysis.html")

@app.route("/history")
def history_page():
    return render_template("history.html")

@app.route("/profile")
def profile_page():
    return render_template("profile.html")

@app.route("/admin")
def admin_page():
    return render_template("admin.html")

# ── API Routes ─────────────────────────────────────────────────────

@app.route("/api/register", methods=["POST"])
def register():
    data = request.get_json() or {}
    username = (data.get("username") or "").strip()
    email = (data.get("email") or "").strip().lower()
    password = (data.get("password") or "").strip()

    if not username or not email or not password:
        return jsonify({"error": "All fields are required."}), 400

    password_hash = bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")

    with engine.begin() as conn:
        result = conn.execute(users.insert().values(
            username=username,
            email=email,
            role="user",
            password_hash=password_hash,
            created_at=datetime.utcnow(),
        ))
        user_id = result.inserted_primary_key[0]

    token = jwt.encode(
        {
            "user_id": user_id, 
            "username": username, 
            "role": "user",
            "exp": datetime.utcnow() + timedelta(hours=24)
        },
        SECRET_KEY, algorithm="HS256"
    )
    return jsonify({"token": token, "redirect": "/analysis"}), 201

@app.route("/api/login", methods=["POST"])
def login():
    data = request.get_json() or {}
    identifier = (data.get("identifier") or "").strip()
    password = (data.get("password") or "").strip()

    with engine.begin() as conn: 
        user = conn.execute(select(users).where(or_(
            users.c.email == identifier.lower(), 
            users.c.username == identifier
        ))).fetchone()
        
        if not user or not bcrypt.checkpw(password.encode("utf-8"), user._mapping["password_hash"].encode("utf-8")):
            return jsonify({"error": "Invalid credentials."}), 401

        user_data = user._mapping
        redirect_url = "/admin" if user_data["role"] == "admin" else "/analysis"

        token = jwt.encode(
            {
                "user_id": user_data["id"],
                "username": user_data["username"],
                "role": user_data["role"],
                "exp": datetime.utcnow() + timedelta(hours=24)
            },
            SECRET_KEY, algorithm="HS256"
        )

    return jsonify({"token": token, "redirect": redirect_url}), 200

@app.route("/api/profile", methods=["GET"])
@require_auth
def get_profile():
    user_id = request.user["user_id"]
    with engine.begin() as conn:
        user = conn.execute(select(users).where(users.c.id == user_id)).fetchone()
        if not user:
            return jsonify({"error": "User not found."}), 404

        user_map = user._mapping
        count = conn.execute(select(func.count()).select_from(analysis_history).where(analysis_history.c.user_id == user_id)).scalar()

    return jsonify({
        "username": user_map["username"],
        "email": user_map["email"],
        "member_since": user_map["created_at"].strftime("%B %d, %Y"),
        "analysis_count": count or 0
    }), 200

@app.route('/api/admin/analytics', methods=["GET"])
@require_auth
def admin_analytics():
    # Security Check
    if request.user.get("role") != "admin":
        return jsonify({"error": "Forbidden: Admin access required"}), 403

    with engine.begin() as conn:
        total_u = conn.execute(select(func.count()).select_from(users)).scalar()
        total_a = conn.execute(select(func.count()).select_from(analysis_history)).scalar()
        
        # Breakdown by sentiment
        pos = conn.execute(select(func.count()).select_from(analysis_history).where(analysis_history.c.sentiment_label == 'positive')).scalar()
        neu = conn.execute(select(func.count()).select_from(analysis_history).where(analysis_history.c.sentiment_label == 'neutral')).scalar()
        neg = conn.execute(select(func.count()).select_from(analysis_history).where(analysis_history.c.sentiment_label == 'negative')).scalar()

    return jsonify({
        "total_users": total_u,
        "total_analyses": total_a,
        "sentiment_distribution": {
            "positive": pos or 0,
            "neutral": neu or 0,
            "negative": neg or 0
        }
    })

@app.route("/api/analyze", methods=["POST"])
@require_auth
def analyze():
    data = request.get_json() or {}
    text = data.get("text", "").strip()

    if not text:
        return jsonify({"error": "No text provided"}), 400

    # Logic
    sentiment = "neutral"
    if "good" in text.lower() or "great" in text.lower():
        sentiment = "positive"
    elif "bad" in text.lower() or "hate" in text.lower():
        sentiment = "negative"

    with engine.begin() as conn:
        conn.execute(analysis_history.insert().values(
            user_id=request.user["user_id"],
            input_text=text,
            sentiment_label=sentiment,
            confidence_score=0.9,
            analysis_timestamp=datetime.utcnow()
        ))
        
    return jsonify({
        "sentiment": sentiment, 
        "confidence_score": 0.9
    }), 200

@app.route("/api/history", methods=["GET"])
@require_auth
def get_history():
    user_id = request.user["user_id"]
    
    with engine.begin() as conn:
        stmt = select(analysis_history).where(analysis_history.c.user_id == user_id).order_by(analysis_history.c.analysis_timestamp.desc())
        results = conn.execute(stmt).fetchall()
        
        history_list = []
        for row in results:
            m = row._mapping
            history_list.append({
                "text": m["input_text"],
                "sentiment": m["sentiment_label"],
                "confidence": m["confidence_score"],
                "date": m["analysis_timestamp"].strftime("%Y-%m-%d %H:%M")
            })

    return jsonify(history_list), 200

if __name__ == "__main__":
    app.run(debug=True)