const ACCOUNTS_STORAGE_KEY = 'forgeflow:accounts';

export type RememberedAccount = {
  username: string;
  email: string;
  displayName: string;
  initials: string;
  authToken: string;
  refreshToken: string;
};

function isRememberedAccount(value: unknown): value is RememberedAccount {
  const candidate = value as Partial<RememberedAccount> | null;
  return Boolean(
    candidate
    && typeof candidate === 'object'
    && typeof candidate.username === 'string'
    && typeof candidate.authToken === 'string'
    && typeof candidate.refreshToken === 'string',
  );
}

export function loadRememberedAccounts(): RememberedAccount[] {
  try {
    const raw = localStorage.getItem(ACCOUNTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isRememberedAccount) : [];
  } catch {
    return [];
  }
}

function saveRememberedAccounts(accounts: RememberedAccount[]): void {
  try {
    localStorage.setItem(ACCOUNTS_STORAGE_KEY, JSON.stringify(accounts));
  } catch {
    // Ignore storage errors (e.g. private browsing with storage disabled).
  }
}

export function upsertRememberedAccount(
  accounts: RememberedAccount[],
  account: RememberedAccount,
): RememberedAccount[] {
  const next = [account, ...accounts.filter((entry) => entry.username !== account.username)];
  saveRememberedAccounts(next);
  return next;
}

export function removeRememberedAccount(accounts: RememberedAccount[], username: string): RememberedAccount[] {
  const next = accounts.filter((entry) => entry.username !== username);
  saveRememberedAccounts(next);
  return next;
}
