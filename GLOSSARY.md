# Opanel

Opanel is a project management app shared by human engineering teams and autonomous AI
agents. This glossary names the concepts its code and docs use.

## API

**Operation**:
One method on one path of the versioned API, such as reading a task or moving it. The web
UI and agents call the same operations.
_Avoid_: endpoint, route, action

**Endpoint contract**:
The single description of an **Operation**: who may call it, what request it accepts, and
the responses it can answer. The API reference is generated from the endpoint contracts.
_Avoid_: spec, route definition, schema

**Problem code**:
The stable machine-readable `code` on an API error body. Clients branch on it (with the
HTTP status), never on `title` or `detail`. Codes are never renamed or reused.
_Avoid_: error code, status code (for this field)

**Problem catalogue**:
The single registry of every **Problem code**: its HTTP status, default detail, documentation
sentence, and any extra body fields or Retry-After rule. Factories, contracts and docs
derive from it.
_Avoid_: error registry, PROBLEM_CODES list (as a separate source of truth)
