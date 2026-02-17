import jwt from 'jsonwebtoken';

const accessSecret = process.env.JWT_SECRET || 'dev_secret';
const refreshSecret = process.env.JWT_REFRESH_SECRET || 'dev_refresh_secret';

type TokenPayload = {
  sub: string;
  email: string;
};

export const signAccessToken = (payload: TokenPayload) =>
  jwt.sign(payload, accessSecret, { expiresIn: '15m' });

export const signRefreshToken = (payload: TokenPayload) =>
  jwt.sign(payload, refreshSecret, { expiresIn: '7d' });

export const verifyAccessToken = (token: string) =>
  jwt.verify(token, accessSecret) as TokenPayload;

export const verifyRefreshToken = (token: string) =>
  jwt.verify(token, refreshSecret) as TokenPayload;
