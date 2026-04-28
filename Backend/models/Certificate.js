const mongoose = require("mongoose");

const certificateSchema = new mongoose.Schema({
  hash: String,
  date: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model("Certificate", certificateSchema);