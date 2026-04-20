// Module-specific types
// Copy this file for each new module
export interface ExampleItem {
  id: string
  name: string
  createdAt: string
}

export interface CreateExampleDto {
  name: string
}

export interface UpdateExampleDto {
  name?: string
}
