import { connectDB, disconnectDB } from '../config/db.js';
import { seedPlans } from '../modules/plans/plan.service.js';

await connectDB();
const plans = await seedPlans();
console.log(`Seeded ${plans.length} plans`);
await disconnectDB();
