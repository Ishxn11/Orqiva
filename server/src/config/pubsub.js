import Redis from "ioredis";

let publisher = null;
let subscriber = null;
const channelListeners = new Map();

function createRedisClient(extraOptions = {}) {
  const baseOptions = {
    connectTimeout: 2000,
    ...extraOptions,
  };

  if (process.env.REDIS_URL) {
    return new Redis(process.env.REDIS_URL, baseOptions);
  }

  return new Redis({
    host: process.env.REDIS_HOST || "127.0.0.1",
    port: Number(process.env.REDIS_PORT || 6379),
    password: process.env.REDIS_PASSWORD || undefined,
    ...baseOptions,
  });
}

export function getWorkspaceRunsChannel(workspaceId) {
  return `orqiva:workspace:${String(workspaceId)}:runs`;
}

function getPublisher() {
  if (!publisher) {
    publisher = createRedisClient({
      maxRetriesPerRequest: 1,
      enableOfflineQueue: false,
    });
    publisher.on("error", (err) => {
      console.error("[PubSub Publisher] Redis error:", err.message);
    });
  }
  return publisher;
}

function getSubscriber() {
  if (!subscriber) {
    subscriber = createRedisClient({
      maxRetriesPerRequest: null,
    });
    subscriber.on("error", (err) => {
      console.error("[PubSub Subscriber] Redis error:", err.message);
    });

    subscriber.on("message", (channel, rawMessage) => {
      const listeners = channelListeners.get(channel);
      if (!listeners || listeners.size === 0) return;

      let parsed;
      try {
        parsed = JSON.parse(rawMessage);
      } catch {
        return;
      }

      for (const listener of listeners) {
        try {
          listener(parsed);
        } catch (err) {
          console.error("[PubSub] Listener error:", err.message);
        }
      }
    });
  }
  return subscriber;
}

/**
 * Publish a workflow run lifecycle event to a workspace-scoped Redis channel.
 * Never blocks workflow execution if Redis is offline or slow.
 */
export async function publishRunEvent(workspaceId, event) {
  if (process.env.NODE_ENV === "test" || !workspaceId) return;

  try {
    const pub = getPublisher();
    if (pub.status !== "ready") return;

    const channel = getWorkspaceRunsChannel(workspaceId);
    const payload = JSON.stringify({
      ...event,
      workspaceId: String(workspaceId),
      timestamp: new Date().toISOString(),
    });

    await Promise.race([
      pub.publish(channel, payload),
      new Promise((resolve) => setTimeout(resolve, 1000)),
    ]);
  } catch (err) {
    console.error("[PubSub] Failed to publish event:", err.message);
  }
}

/**
 * Subscribe to real-time run events for a single workspace.
 * Returns an unsubscribe cleanup function.
 */
export async function subscribeWorkspaceRuns(workspaceId, listener) {
  const channel = getWorkspaceRunsChannel(workspaceId);
  const sub = getSubscriber();

  let listeners = channelListeners.get(channel);
  const isFirstSubscriber = !listeners;

  if (!listeners) {
    listeners = new Set();
    channelListeners.set(channel, listeners);
  }

  listeners.add(listener);

  if (isFirstSubscriber) {
    await sub.subscribe(channel);
  }

  return async () => {
    const current = channelListeners.get(channel);
    if (!current) return;

    current.delete(listener);

    if (current.size === 0) {
      channelListeners.delete(channel);
      try {
        await sub.unsubscribe(channel);
      } catch (err) {
        console.error("[PubSub] Failed to unsubscribe:", err.message);
      }
    }
  };
}

export async function closePubSub() {
  if (publisher) {
    publisher.disconnect();
    publisher = null;
  }
  if (subscriber) {
    subscriber.disconnect();
    subscriber = null;
  }
  channelListeners.clear();
}
