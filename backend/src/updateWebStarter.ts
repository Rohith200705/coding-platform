import mongoose from 'mongoose';
import dns from 'dns';
import { env } from './config/env';

// Local resolver refuses SRV queries; use Google DNS (mirrors config/db.ts).
dns.setServers(['8.8.8.8', '8.8.4.4']);
import { Challenge } from './models/Challenge';
import webProblems from './seed/web-problems.json';

async function updateWebStarter(): Promise<void> {
  try {
    await mongoose.connect(env.MONGODB_URI);

    const problems = webProblems as any[];
    const ops = problems.map((p) => ({
      updateOne: {
        filter: { slug: p.slug },
        update: { $set: { starterCode: p.starterCode } },
      },
    }));

    const result = await Challenge.bulkWrite(ops, { ordered: false });
    console.log(
      `Web starterCode update: ${result.matchedCount} matched, ${result.modifiedCount} modified.`
    );

    const sample = await Challenge.findOne({ course: 'web' }).select('day title starterCode');
    console.log('Sample:', sample?.day, sample?.title, Object.keys(sample?.starterCode ?? {}));
  } catch (error) {
    console.error('Failed to update web starterCode:', error);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

void updateWebStarter();
