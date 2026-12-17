"use client";

import { Client, Account, Realtime } from "appwrite";

let cachedClient: Client | null = null;

export function getBrowserAppwriteClient(): Client | null {
  const endpoint = process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT;
  const projectId = process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID;

  if (!endpoint || !projectId) {
    return null;
  }

  if (!cachedClient) {
    cachedClient = new Client().setEndpoint(endpoint).setProject(projectId);
  }
  return cachedClient;
}

export function getBrowserAccount(): Account | null {
  const client = getBrowserAppwriteClient();
  return client ? new Account(client) : null;
}

export function getBrowserRealtime(): Realtime | null {
  const client = getBrowserAppwriteClient();
  return client ? new Realtime(client) : null;
}
