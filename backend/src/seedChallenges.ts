import mongoose from 'mongoose';
import { env } from './config/env';
import { Challenge } from './models/Challenge';
import {
  allPythonChallenges,
  allCChallenges,
  allCppChallenges,
  allJavaChallenges,
  allWebChallenges,
  allDSChallenges,
} from './seed/challenges';

async function seedChallenges(): Promise<void> {
  try {
    await mongoose.connect(env.MONGODB_URI);

    const indexes = await Challenge.collection.indexes();
    const legacyDayIndex = indexes.find(
      (index) => index.name === 'day_1' && index.unique
    );
    if (legacyDayIndex) {
      await Challenge.collection.dropIndex(legacyDayIndex.name!);
      console.log('Dropped obsolete unique day index.');
    }

    const challenges = [
      ...allPythonChallenges,
      ...allCChallenges,
      ...allCppChallenges,
      ...allJavaChallenges,
      ...allWebChallenges,
      ...allDSChallenges,
    ];

    const result = await Challenge.bulkWrite(
      challenges.map((challenge) => ({
        updateOne: {
          filter: { slug: challenge.slug },
          update: { $setOnInsert: challenge },
          upsert: true,
        },
      })),
      { ordered: true }
    );

    console.log(
      `Challenge seed complete: ${result.upsertedCount} added, ${result.matchedCount} already existed.`
    );
  } catch (error) {
    console.error('Failed to seed challenges:', error);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

void seedChallenges();
