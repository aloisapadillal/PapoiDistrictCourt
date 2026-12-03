
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const readline = require('node:readline');

const dir = path.join(__dirname, 'private');
const file = path.join(dir, 'faculty.json');

fs.mkdirSync(dir, { recursive: true });

if (fs.existsSync(file)) {
  console.error('Faculty account already exists.');
  process.exit(1);
}

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

rl.question('Choose a Court Faculty password (8+ characters): ', password => {
  rl.close();

  if (password.length < 8) {
    console.error('Password must have at least 8 characters.');
    process.exitCode = 1;
    return;
  }

  const salt = crypto.randomBytes(16).toString('hex');
  const codeHash = crypto.scryptSync(password, salt, 64).toString('hex');

  fs.writeFileSync(
    file,
    JSON.stringify({ salt, codeHash }, null, 2),
    { mode: 0o600 }
  );

  console.log('Court Faculty credentials created.');
  console.log('Username: faculty');
});
