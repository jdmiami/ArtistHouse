// The host's setup walkthrough: its steps and the starter quests. Pure and shared by server and client.

export const SETUP_STEPS = [
  { id: "you", label: "You", title: "You're the host" },
  { id: "look", label: "Your character", title: "Your character" },
  { id: "rules", label: "House rules", title: "House rules" },
  { id: "spots", label: "Rooms & spots", title: "Rooms & spots" },
  { id: "rent", label: "Rent", title: "Rent" },
  { id: "quests", label: "First quests", title: "First quests" },
  { id: "open", label: "Open the doors", title: "Open the doors" },
] as const;
export type SetupStep = (typeof SETUP_STEPS)[number]["id"];

export const setupIndex = (s: string | null | undefined) => SETUP_STEPS.findIndex((x) => x.id === s);

export const STARTER_QUESTS = [
  { title: "Take out trash & recycling", zone: "kitchen", category: "cleaning", points: 5, est_minutes: 15, recurrence: "weekly" },
  { title: "Deep clean the kitchen", zone: "kitchen", category: "cleaning", points: 20, est_minutes: 90, recurrence: "weekly" },
  { title: "Clean bathrooms", zone: "bathrooms", category: "cleaning", points: 15, est_minutes: 60, recurrence: "weekly" },
  { title: "Water the garden", zone: "garden", category: "garden", points: 5, est_minutes: 20, recurrence: "daily" },
  { title: "Sweep & mop the studios", zone: "studio", category: "cleaning", points: 15, est_minutes: 45, recurrence: "weekly" },
  { title: "Restock toilet paper & soap", zone: "bathrooms", category: "errand", points: 5, est_minutes: 20, recurrence: "biweekly" },
  { title: "Check smoke detectors & fire extinguishers", zone: "common", category: "maintenance", points: 10, est_minutes: 30, recurrence: "monthly" },
  { title: "Clear gutters", zone: "exterior", category: "maintenance", points: 30, est_minutes: 120, recurrence: "monthly", priority: "high" },
  { title: "Organize the workshop tool wall", zone: "workshop", category: "maintenance", points: 20, est_minutes: 90, recurrence: "none" },
  { title: "Patch & paint gallery walls between shows", zone: "gallery", category: "repair", points: 25, est_minutes: 120, recurrence: "none" },
];
