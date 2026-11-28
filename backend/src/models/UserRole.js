const mongoose = require('mongoose');

const userRoleSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      unique: true,
      enum: ['super_admin', 'employee'],
      lowercase: true,
      trim: true,
    },
    label: {
      type: String,
      required: true,
      trim: true,
    },
    permissions: {
      type: [String],
      default: [],
    },
  },
  {
    collection: 'user_roles',
    timestamps: true,
  }
);

module.exports = mongoose.model('UserRole', userRoleSchema);
