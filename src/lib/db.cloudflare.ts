import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../generated/worker-prisma/index.js";
import { readRuntimeBinding } from "@/lib/runtime-env";

type HyperdriveBinding = { connectionString: string };

type Client = InstanceType<typeof PrismaClient>;

function createClient(): Client {
  const hyperdrive = readRuntimeBinding<HyperdriveBinding>("HYPERDRIVE");
  if (!hyperdrive?.connectionString) {
    throw new Error("Missing Cloudflare Hyperdrive binding HYPERDRIVE");
  }
  const adapter = new PrismaPg({ connectionString: hyperdrive.connectionString });
  return new PrismaClient({ adapter });
}

async function withClient<T>(operation: (client: Client) => Promise<T>): Promise<T> {
  const client = createClient();
  try {
    return await operation(client);
  } finally {
    await client.$disconnect();
  }
}

const prismaProxy = new Proxy({} as Client, {
  get(_target, property) {
    if (property === "$transaction") {
      return (callback: (tx: unknown) => Promise<unknown>, options?: unknown) =>
        withClient((client) =>
          client.$transaction(callback as never, options as never) as Promise<unknown>,
        );
    }

    if (typeof property !== "string" || property.startsWith("$")) {
      return undefined;
    }

    return new Proxy({}, {
      get(_model, operation) {
        if (typeof operation !== "string") return undefined;
        return (...args: unknown[]) =>
          withClient(async (client) => {
            const delegate = (client as unknown as Record<string, Record<string, (...params: unknown[]) => Promise<unknown>>>)[property];
            return delegate[operation](...args);
          });
      },
    });
  },
});

export const prisma = prismaProxy;
