function cleanUserId(userId) {
  if (String(userId).startsWith("E")) {
    return String(userId).substring(1);
  } else {
    return String(userId);
  }
}

module.exports = { cleanUserId };
