try {
  require('dotenv');
  require('express');
  require('cors');
  require('@prisma/client');
  require('bcryptjs');
  require('jsonwebtoken');
  console.log("All modules found");
} catch (e) {
  console.log("Error loading module:", e.message);
}
