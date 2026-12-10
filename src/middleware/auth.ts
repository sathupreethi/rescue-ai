import type { Request, Response, NextFunction } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { verifyDemoToken } from '../lib/demoToken.ts';
import { adminAuth } from '../lib/firebase-admin.ts';

export interface AuthRequest extends Request {
  user?: Pick<DecodedIdToken, 'uid' | 'email'> & { name?: string };
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized: Missing authentication token.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Unauthorized: Empty authentication token.' });
    return;
  }

  const demoUser = verifyDemoToken(token);
  if (demoUser) {
    req.user = {
      uid: demoUser.uid,
      email: demoUser.email,
      name: demoUser.name,
    };
    next();
    return;
  }

  try {
    req.user = await adminAuth.verifyIdToken(token);
    next();
    return;
  } catch (error) {
    console.error('Error verifying auth token:', error);
    res.status(401).json({ error: 'Unauthorized: Session expired or invalid. Please sign in again.' });
    return;
  }
};
