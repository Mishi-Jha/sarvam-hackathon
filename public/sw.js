// Shows reminders when KaamAI is closed. It does nothing else: pages are not cached.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  const { title, body, taskId } = event.data?.json() ?? { title: "KaamAI", body: "You have a reminder." };
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: "/icon-192.png",
      badge: "/badge.png",
      // A newer reminder for the same task replaces the old one, and still makes a sound.
      tag: taskId ?? "kaamai",
      renotify: true,
      data: { taskId },
      actions: taskId ? [{ action: "done", title: "Done" }, { action: "snooze", title: "In 1 hour" }] : [],
    }),
  );
});

async function openApp() {
  const [open] = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  return open ? open.focus() : self.clients.openWindow("/");
}

async function act(taskId, action) {
  const response = await fetch(`/api/tasks/${taskId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action }),
  }).catch(() => null);
  // Opening the app shows the task as it really is, instead of failing silently.
  if (!response?.ok) return openApp();
  for (const client of await self.clients.matchAll({ type: "window", includeUncontrolled: true })) client.postMessage("changed");
}

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const { taskId } = event.notification.data ?? {};
  event.waitUntil(event.action && taskId ? act(taskId, event.action) : openApp());
});
