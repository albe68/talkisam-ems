const mongoose = require('mongoose');

const userCredentialSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    passwordHash: {
      type: String,
      default: null,
    },
    inviteTokenHash: {
      type: String,
      default: null,
      index: { sparse: true },
    },
    inviteExpiresAt: {
      type: Date,
      default: null,
    },
    passwordUpdatedAt: {
      type: Date,
      default: null,
    },
  },
  {
    collection: 'user_credentials',
    timestamps: true,
  }
);

module.exports = mongoose.model('UserCredential', userCredentialSchema);
