import { everyPage } from "@/lib/api-client";
import { listProjectsContract } from "@/lib/schemas/projects";

// What the Agents page adds to the contract client (WS-077, WS-160): its other calls use
// `callApi` with their contracts.

export interface ProjectChoice {
  id: string;
  name: string;
  archived: boolean;
}

/** Every project, active then archived, every page of each (WS-077 question 2). */
export async function listAllProjects(): Promise<ProjectChoice[]> {
  const choices: ProjectChoice[] = [];
  for (const archived of [false, true]) {
    const projects = await everyPage(listProjectsContract, {
      query: archived ? { archived: "true" } : {},
    });
    for (const project of projects) {
      choices.push({ id: project.id, name: project.name, archived });
    }
  }
  return choices;
}
