const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

// By default the tests start an in-memory MongoDB. Set MONGO_TEST_URI to use an
// existing server instead (e.g. Docker or CI), such as
// mongodb://127.0.0.1:27017/jobtrack_test. The database is wiped, so its name must contain "test".
const externalUri = process.env.MONGO_TEST_URI;
let mongo;

process.env.JWT_SECRET = 'test-secret';
process.env.NODE_ENV = 'test';

beforeAll(async () => {
  if (externalUri) {
    await mongoose.connect(externalUri);
    if (!/test/i.test(mongoose.connection.name)) {
      await mongoose.disconnect();
      throw new Error(`Refusing to run tests against "${mongoose.connection.name}": database name must contain "test".`);
    }
  } else {
    mongo = await MongoMemoryServer.create();
    await mongoose.connect(mongo.getUri());
  }
  // Make sure unique indexes (e.g. user email) exist before tests rely on them.
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
});

afterEach(async () => {
  const { collections } = mongoose.connection;
  await Promise.all(Object.values(collections).map((c) => c.deleteMany({})));
});

afterAll(async () => {
  if (externalUri && mongoose.connection.readyState === 1) await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});
