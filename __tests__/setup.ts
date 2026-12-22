// Shared mocks for unit tests. Tests cover pure logic only, so anything that
// would reach a device API or the network is stubbed out here.
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

// services/auth.ts builds a live Supabase client at import time.
jest.mock('../src/services/auth', () => ({ coupleClient: {} }));
