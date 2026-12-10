const fs = require('node:fs');
const path = require('node:path');

function loadEnvFile() {
  const envPath = path.resolve(__dirname, '..', '.env');
  if (!fs.existsSync(envPath)) return;

  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const separatorIndex = trimmed.indexOf('=');
    if (separatorIndex === -1) continue;

    const key = trimmed.slice(0, separatorIndex).trim();
    let value = trimmed.slice(separatorIndex + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (!(key in process.env)) {
      process.env[key] = value;
    }
  }
}

loadEnvFile();

function getAccessTokenSecret() {
  return process.env.ACCESS_TOKEN_SECRET || 'dev_secret_key_change_in_production';
}

function getRefreshTokenSecret() {
  return process.env.REFRESH_TOKEN_SECRET || 'dev_refresh_secret_key_change_in_production';
}

function getAccessTokenExpiresIn() {
  return process.env.ACCESS_TOKEN_EXPIRES_IN || '1800s';
}

function getRefreshTokenExpiresIn() {
  return process.env.REFRESH_TOKEN_EXPIRES_IN || '7d';
}

module.exports = {
  ACCESS_TOKEN_SECRET: getAccessTokenSecret(),
  REFRESH_TOKEN_SECRET: getRefreshTokenSecret(),
  ACCESS_TOKEN_EXPIRES_IN: getAccessTokenExpiresIn(),
  REFRESH_TOKEN_EXPIRES_IN: getRefreshTokenExpiresIn(),
  getAccessTokenSecret,
  getRefreshTokenSecret,
  getAccessTokenExpiresIn,
  getRefreshTokenExpiresIn
};
