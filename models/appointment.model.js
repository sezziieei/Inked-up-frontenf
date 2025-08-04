// models/appointment.model.js
module.exports = (sequelize, DataTypes) => {
  const Appointment = sequelize.define('appointment', {
    userId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    artistId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    timeSlot: {
      type: DataTypes.DATE,
      allowNull: false,
    },
    imageUrl: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    status: {
      type: DataTypes.ENUM('pending', 'confirmed', 'cancelled'),
      defaultValue: 'pending',
    }
  }, {
    timestamps: true,
    paranoid: true,
  });

  
  return Appointment;
};
