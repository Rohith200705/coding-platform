import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { env } from './config/env';
import { User } from './models/User';

const demoAccount = {
  name: 'Rohith',
  username: 'rohith',
  email: 'rohith@abtalks.dev',
  password: 'password123',
};

async function seedDemoUser(): Promise<void> {
  try {
    await mongoose.connect(env.MONGODB_URI);

    const matches = await User.find({
      $or: [
        { email: demoAccount.email },
        { username: demoAccount.username },
      ],
    }).select('_id email username');

    if (matches.length > 1) {
      throw new Error(
        'The demo email and username belong to different accounts; no changes were made.'
      );
    }

    const password = await bcrypt.hash(demoAccount.password, 10);
    const existingUser = matches[0];

    if (existingUser) {
      if (
        existingUser.email !== demoAccount.email ||
        existingUser.username !== demoAccount.username
      ) {
        throw new Error(
          'The demo email or username is already used by another account; no changes were made.'
        );
      }

      await User.updateOne({ _id: existingUser._id }, { $set: { password } });
    } else {
      await User.create({ ...demoAccount, password });
    }

    console.log('Demo account is ready. You can now log in with the credentials shown on the login page.');
  } catch (error) {
    console.error('Failed to prepare demo account:', error);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

void seedDemoUser();
