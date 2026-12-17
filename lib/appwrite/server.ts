import {
  Client,
  Account,
  TablesDB,
  Storage,
  Users,
  Functions,
} from "node-appwrite";
import { cookies } from "next/headers";
import { APPWRITE_CONFIG, SESSION_COOKIE_NAME } from "./config";

/**
 * Creates a privileged server-side Appwrite client using the project API key.
 * Never expose this client or its key to the browser.
 */
export function createAdminClient() {
  const endpoint = process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT;
  const projectId = process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID;
  const apiKey = process.env.APPWRITE_API_KEY;

  if (!endpoint || !projectId || !apiKey) {
    throw new Error(
      "Appwrite admin credentials are not configured. Set NEXT_PUBLIC_APPWRITE_ENDPOINT, NEXT_PUBLIC_APPWRITE_PROJECT_ID, and APPWRITE_API_KEY."
    );
  }

  const client = new Client()
    .setEndpoint(endpoint)
    .setProject(projectId)
    .setKey(apiKey);

  return {
    client,
    account: new Account(client),
    tablesDB: new TablesDB(client),
    storage: new Storage(client),
    users: new Users(client),
    functions: new Functions(client),
  };
}

/**
 * Creates a user-scoped server-side Appwrite client from an HTTP-only session cookie.
 */
export async function createSessionClient(explicitSecret?: string) {
  const endpoint = process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT;
  const projectId = process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID;

  if (!endpoint || !projectId) {
    throw new Error("Appwrite public endpoint/project ID not configured.");
  }

  let sessionSecret = explicitSecret;
  if (!sessionSecret) {
    const cookieStore = await cookies();
    sessionSecret = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  }

  if (!sessionSecret) {
    throw new Error("No active session");
  }

  const client = new Client()
    .setEndpoint(endpoint)
    .setProject(projectId)
    .setSession(sessionSecret);

  return {
    client,
    account: new Account(client),
    tablesDB: new TablesDB(client),
    storage: new Storage(client),
  };
}

export { APPWRITE_CONFIG };
