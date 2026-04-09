from flask import Blueprint, request, jsonify
import uuid
import hashlib

auth_bp = Blueprint('auth', __name__)

# In-memory user storage (in production, use a database)
users_db = {}

def hash_password(password):
    """Hash password using SHA256"""
    return hashlib.sha256(password.encode()).hexdigest()

def generate_user_id():
    """Generate unique user ID"""
    return str(uuid.uuid4())

@auth_bp.route('/auth/register', methods=['POST'])
def register():
    """Register a new user"""
    try:
        data = request.get_json()
        name = data.get('name')
        email = data.get('email')
        password = data.get('password')
        
        if not name or not email or not password:
            return jsonify({'error': 'Name, email and password are required'}), 400
        
        # Check if email already exists
        for user in users_db.values():
            if user['email'] == email:
                return jsonify({'error': 'Email already registered'}), 400
        
        # Create new user
        user_id = generate_user_id()
        users_db[user_id] = {
            'id': user_id,
            'name': name,
            'email': email,
            'password': hash_password(password),
            'createdAt': str(uuid.uuid4()),  # timestamp
            'totalDetections': 0,
            'todayDetections': 0,
            'lastResetDate': None,
            'isAdmin': False
        }
        
        return jsonify({
            'success': True,
            'user': {
                'id': user_id,
                'name': name,
                'email': email
            }
        })
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@auth_bp.route('/auth/login', methods=['POST'])
def login():
    """Login user"""
    try:
        data = request.get_json()
        email = data.get('email')
        password = data.get('password')
        
        if not email or not password:
            return jsonify({'error': 'Email and password are required'}), 400
        
        # Find user by email
        user = None
        for u in users_db.values():
            if u['email'] == email:
                user = u
                break
        
        if not user or user['password'] != hash_password(password):
            return jsonify({'error': 'Invalid email or password'}), 401
        
        return jsonify({
            'success': True,
            'user': {
                'id': user['id'],
                'name': user['name'],
                'email': user['email'],
                'isAdmin': user.get('isAdmin', False),
                'totalDetections': user.get('totalDetections', 0),
                'todayDetections': user.get('todayDetections', 0)
            }
        })
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@auth_bp.route('/auth/users', methods=['GET'])
def get_all_users():
    """Get all users (for admin panel)"""
    try:
        # Return all users with their stats (exclude passwords)
        users = []
        for user in users_db.values():
            users.append({
                'id': user['id'],
                'name': user['name'],
                'email': user['email'],
                'totalDetections': user.get('totalDetections', 0),
                'todayDetections': user.get('todayDetections', 0),
                'isAdmin': user.get('isAdmin', False)
            })
        return jsonify({'users': users})
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@auth_bp.route('/auth/stats/<user_id>', methods=['GET'])
def get_user_stats(user_id):
    """Get user stats"""
    try:
        user = users_db.get(user_id)
        if not user:
            return jsonify({'error': 'User not found'}), 404
        
        return jsonify({
            'totalDetections': user.get('totalDetections', 0),
            'todayDetections': user.get('todayDetections', 0)
        })
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@auth_bp.route('/auth/stats/<user_id>', methods=['POST'])
def update_user_stats(user_id):
    """Update user detection stats"""
    try:
        data = request.get_json()
        detection_count = data.get('detectionCount', 1)
        
        if user_id not in users_db:
            return jsonify({'error': 'User not found'}), 404
        
        user = users_db[user_id]
        user['totalDetections'] = user.get('totalDetections', 0) + detection_count
        user['todayDetections'] = user.get('todayDetections', 0) + detection_count
        
        return jsonify({
            'success': True,
            'totalDetections': user['totalDetections'],
            'todayDetections': user['todayDetections']
        })
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@auth_bp.route('/auth/user/<user_id>', methods=['DELETE'])
def delete_user(user_id):
    """Delete a user"""
    try:
        if user_id not in users_db:
            return jsonify({'error': 'User not found'}), 404
        
        # Prevent deleting admin
        if user_id == 'admin-001':
            return jsonify({'error': 'Cannot delete admin user'}), 400
        
        del users_db[user_id]
        return jsonify({'success': True, 'message': 'User deleted successfully'})
    except Exception as e:
        return jsonify({'error': str(e)}), 500

# Initialize with a default admin user
def init_default_users():
    """Create default admin user"""
    admin_id = 'admin-001'
    if admin_id not in users_db:
        users_db[admin_id] = {
            'id': admin_id,
            'name': 'Admin',
            'email': 'admin@yolo.com',
            'password': hash_password('admin123'),
            'createdAt': 'default',
            'totalDetections': 0,
            'todayDetections': 0,
            'lastResetDate': None,
            'isAdmin': True
        }
    return users_db

# Initialize default users
init_default_users()
