import {useEffect, useState} from 'react';

// Context is the authenticated user plus the active museum. Tokens rotate as
// part of an ordinary refresh and are deliberately not part of this identity.
export function requestContextKey({userId, museumId, isAuthenticated}) {
  if (!isAuthenticated) return '';
  return `${userId || ''}\u0000${museumId || ''}`;
}

export function createRequestEpoch(key, id = 0, mounted = false) {
  return {
    key,
    id,
    mounted,
    runs: new Map(),
    identity() {
      return `${this.key}\u0000${this.id}`;
    },
    capture(block = 'default') {
      const run = (this.runs.get(block) || 0) + 1;
      this.runs.set(block, run);
      return {key: this.key, id: this.id, block, run};
    },
    matches(token) {
      return Boolean(
        token
        && this.mounted
        && token.key === this.key
        && token.id === this.id
        && (token.block === undefined || token.run === undefined || this.runs.get(token.block) === token.run),
      );
    },
  };
}

// Advance during render: React discards this render before children commit, so
// no frame can show data captured under the previous user/museum.
export function useRequestEpoch(key) {
  const [epoch, setEpoch] = useState(() => createRequestEpoch(key, 0, true));
  if (epoch.key !== key) {
    setEpoch(createRequestEpoch(key, epoch.id + 1, true));
  }
  const current = epoch.key === key ? epoch : createRequestEpoch(key, epoch.id + 1, true);

  useEffect(() => {
    current.mounted = true;
    return () => {
      current.mounted = false;
      current.runs.clear();
    };
  }, [current]);

  return current;
}
