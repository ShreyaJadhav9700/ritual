from flask import Flask, render_template, request, jsonify, session, redirect, url_for
from flask_sqlalchemy import SQLAlchemy
from flask_login import LoginManager, UserMixin, login_user, logout_user, login_required, current_user
from werkzeug.security import generate_password_hash, check_password_hash
from datetime import datetime, timedelta
import os

app = Flask(__name__)
app.config['SECRET_KEY'] = os.environ.get('SECRET_KEY', 'ritual-dev-secret-change-in-prod')
app.config['SQLALCHEMY_DATABASE_URI'] = os.environ.get('DATABASE_URL', 'sqlite:///ritual.db')
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False

db = SQLAlchemy(app)
login_manager = LoginManager(app)
login_manager.login_view = 'login_page'

# ── Models ────────────────────────────────────────────────────────────────────

class User(UserMixin, db.Model):
    id       = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(80),  unique=True, nullable=False)
    email    = db.Column(db.String(120), unique=True, nullable=False)
    password = db.Column(db.String(256), nullable=False)
    theme    = db.Column(db.String(20),  default='forest')
    created  = db.Column(db.DateTime,    default=datetime.utcnow)
    habits   = db.relationship('Habit', backref='owner', lazy=True, cascade='all, delete-orphan')

class Habit(db.Model):
    id          = db.Column(db.Integer, primary_key=True)
    user_id     = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    name        = db.Column(db.String(100), nullable=False)
    icon        = db.Column(db.String(10),  default='✨')
    color       = db.Column(db.String(20),  default='accent1')
    created     = db.Column(db.DateTime,    default=datetime.utcnow)
    completions = db.relationship('Completion', backref='habit', lazy=True, cascade='all, delete-orphan')

class Completion(db.Model):
    id       = db.Column(db.Integer, primary_key=True)
    habit_id = db.Column(db.Integer, db.ForeignKey('habit.id'), nullable=False)
    date     = db.Column(db.String(10), nullable=False)  # YYYY-MM-DD
    __table_args__ = (db.UniqueConstraint('habit_id', 'date'),)

@login_manager.user_loader
def load_user(uid):
    return User.query.get(int(uid))

# ── Helpers ───────────────────────────────────────────────────────────────────

def streak_for(habit):
    dates = {c.date for c in habit.completions}
    count = 0
    day   = datetime.utcnow().date()
    while str(day) in dates:
        count += 1
        day -= timedelta(days=1)
    return count

def week_days():
    return [(datetime.utcnow().date() - timedelta(days=i)).isoformat()
            for i in range(6, -1, -1)]

# ── Auth pages ────────────────────────────────────────────────────────────────

@app.route('/login')
def login_page():
    if current_user.is_authenticated:
        return redirect(url_for('index'))
    return render_template('auth.html', mode='login')

@app.route('/signup')
def signup_page():
    if current_user.is_authenticated:
        return redirect(url_for('index'))
    return render_template('auth.html', mode='signup')

@app.route('/')
@login_required
def index():
    return render_template('index.html', theme=current_user.theme,
                           username=current_user.username)

# ── Auth API ──────────────────────────────────────────────────────────────────

@app.route('/api/signup', methods=['POST'])
def signup():
    d = request.json
    if not d.get('username') or not d.get('email') or not d.get('password'):
        return jsonify({'error': 'All fields required'}), 400
    if len(d['password']) < 6:
        return jsonify({'error': 'Password must be at least 6 characters'}), 400
    if User.query.filter_by(username=d['username']).first():
        return jsonify({'error': 'Username already taken'}), 400
    if User.query.filter_by(email=d['email']).first():
        return jsonify({'error': 'Email already registered'}), 400
    user = User(username=d['username'], email=d['email'],
                password=generate_password_hash(d['password']))
    db.session.add(user)
    db.session.commit()
    login_user(user, remember=True)
    return jsonify({'success': True})

@app.route('/api/login', methods=['POST'])
def login():
    d = request.json
    user = User.query.filter_by(email=d.get('email', '')).first()
    if not user or not check_password_hash(user.password, d.get('password', '')):
        return jsonify({'error': 'Invalid email or password'}), 401
    login_user(user, remember=True)
    return jsonify({'success': True})

@app.route('/api/logout', methods=['POST'])
@login_required
def logout():
    logout_user()
    return jsonify({'success': True})

# ── Habits API ────────────────────────────────────────────────────────────────

@app.route('/api/habits', methods=['GET'])
@login_required
def get_habits():
    days = week_days()
    today = datetime.utcnow().date().isoformat()
    result = []
    for h in current_user.habits:
        dates = {c.date for c in h.completions}
        result.append({
            'id':             h.id,
            'name':           h.name,
            'icon':           h.icon,
            'color':          h.color,
            'streak':         streak_for(h),
            'total':          len(h.completions),
            'weekly':         [d in dates for d in days],
            'completed_today': today in dates,
        })
    return jsonify({'habits': result, 'days': days, 'theme': current_user.theme})

@app.route('/api/habits', methods=['POST'])
@login_required
def add_habit():
    d = request.json
    if not d.get('name'):
        return jsonify({'error': 'Name required'}), 400
    h = Habit(user_id=current_user.id, name=d['name'],
              icon=d.get('icon', '✨'), color=d.get('color', 'accent1'))
    db.session.add(h)
    db.session.commit()
    return jsonify({'success': True, 'habit': {'id': h.id, 'name': h.name,
                                                'icon': h.icon, 'color': h.color}})

@app.route('/api/habits/<int:hid>', methods=['DELETE'])
@login_required
def delete_habit(hid):
    h = Habit.query.filter_by(id=hid, user_id=current_user.id).first_or_404()
    db.session.delete(h)
    db.session.commit()
    return jsonify({'success': True})

@app.route('/api/toggle', methods=['POST'])
@login_required
def toggle():
    d    = request.json
    hid  = d['habit_id']
    date = d.get('date', datetime.utcnow().date().isoformat())
    h    = Habit.query.filter_by(id=hid, user_id=current_user.id).first_or_404()
    existing = Completion.query.filter_by(habit_id=hid, date=date).first()
    if existing:
        db.session.delete(existing)
        db.session.commit()
        return jsonify({'success': True, 'completed': False})
    c = Completion(habit_id=hid, date=date)
    db.session.add(c)
    db.session.commit()
    return jsonify({'success': True, 'completed': True})

@app.route('/api/theme', methods=['POST'])
@login_required
def set_theme():
    current_user.theme = request.json['theme']
    db.session.commit()
    return jsonify({'success': True})

@app.route('/api/stats', methods=['GET'])
@login_required
def get_stats():
    habits = current_user.habits
    today  = datetime.utcnow().date().isoformat()
    completed_today = sum(
        1 for h in habits
        if any(c.date == today for c in h.completions)
    )
    total_completions = sum(len(h.completions) for h in habits)
    best_streak = max((streak_for(h) for h in habits), default=0)
    return jsonify({
        'total_habits':      len(habits),
        'completed_today':   completed_today,
        'total_completions': total_completions,
        'best_streak':       best_streak,
    })

# ── Bootstrap ─────────────────────────────────────────────────────────────────

if __name__ == '__main__':
    with app.app_context():
        db.create_all()
    app.run(debug=True, port=5000)
