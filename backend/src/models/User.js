const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    userRoleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'UserRole',
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ['INVITED', 'ACTIVE', 'SUSPENDED'],
      default: 'INVITED',
      index: true,
    },
    isInvited: {
      type: Boolean,
      default: true,
    },
    invitedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    lastLoginAt: {
      type: Date,
      default: null,
    },
  },
  {
    collection: 'users',
    timestamps: true,
  }
);

userSchema.index({ userRoleId: 1, status: 1 });

module.exports = mongoose.model('User', userSchema);
