const fs = require('fs');
try {
  require('dotenv');
  require('express');
  require('cors');
  require('@prisma/client');
  require('bcryptjs');
  require('jsonwebtoken');
  fs.writeFileSync('module_check.json', JSON.stringify({status: "ok"}));
} catch (e) {
  fs.writeFileSync('module_check.json', JSON.stringify({error: "true", message: e.message}));
}
