const Sequelize = require('sequelize');
const dbConfig = require('../config/db.config');

const sequelize = new Sequelize(dbConfig.DB, dbConfig.USER, dbConfig.PASSWORD, {
  host: dbConfig.HOST,
  dialect: dbConfig.dialect,
});

const db = {};
db.Sequelize = Sequelize;
db.sequelize = sequelize;

db.user = require('./user.model')(sequelize, Sequelize.DataTypes);
db.appointment = require('./appointment.model')(sequelize, Sequelize.DataTypes);

db.appointment.belongsTo(db.user, { as: 'user', foreignKey: 'userId' });
db.appointment.belongsTo(db.user, { as: 'artist', foreignKey: 'artistId' });

Object.keys(db).forEach(modelName => {
  if (db[modelName].associate) {
    db[modelName].associate(db);
  }
});

module.exports = db;

