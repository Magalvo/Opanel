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
