class TestSequencer {
  // Preserve default ordering; suitable for unit tests that don't depend on sequencing
  sort(tests) {
    return tests;
  }

  shard(tests) {
    return tests;
  }
}

module.exports = TestSequencer;