const pool = require('./database');

class UsersAppdb {
  async findAll() {
    const result = await pool.query(
      'SELECT id, name, email, created_at FROM users_appdb ORDER BY id'
    );

    return result.rows;
  }
}

module.exports = UsersAppdb;
