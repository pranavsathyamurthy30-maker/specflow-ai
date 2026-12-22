import yaml from "js-yaml";

export function generateOpenApiSpec(parsed, options = {}) {
  const title = options.apiTitle || "SpecFlow Analyzed API";
  const baseUrl =
    options.baseUrl ||
    (parsed.framework === "fastapi"
      ? "http://localhost:8000"
      : parsed.framework === "flask"
      ? "http://localhost:5000"
      : "http://localhost:4000");

  const paths = {};
  const needsAuth = parsed.endpoints.some((e) => e.requiresAuth);

  for (const ep of parsed.endpoints) {
    if (!paths[ep.path]) paths[ep.path] = {};

    const parameters = [
      ...ep.pathParams.map((p) => ({
        name: p.name,
        in: "path",
        required: true,
        schema: { type: p.type || "string" },
        description: p.description || `${p.name} identifier`,
      })),
      ...ep.queryParams.map((q) => ({
        name: q.name,
        in: "query",
        required: Boolean(q.required),
        schema: { type: q.type || "string" },
        description: q.description || `${q.name} query filter`,
      })),
    ];

    const operation = {
      tags: [ep.tag || "General"],
      summary: ep.summary,
      operationId: ep.id,
      responses: buildResponses(ep),
    };

    if (parameters.length) {
      operation.parameters = parameters;
    }

    if (ep.requiresAuth) {
      operation.security = [{ BearerAuth: [] }];
    }

    if (["post", "put", "patch"].includes(ep.method) && ep.bodyFields.length) {
      const properties = {};
      const required = [];
      for (const f of ep.bodyFields) {
        properties[f.name] = {
          type: f.type || "string",
          example: f.example,
        };
        if (f.required) required.push(f.name);
      }
      operation.requestBody = {
        required: true,
        content: {
          "application/json": {
            schema: {
              type: "object",
              ...(required.length ? { required } : {}),
              properties,
            },
          },
        },
      };
    }

    paths[ep.path][ep.method] = operation;
  }

  const specObject = {
    openapi: "3.0.3",
    info: {
      title,
      version: "1.0.0",
      description: `Auto-generated OpenAPI 3.0.3 specification from ${parsed.framework} source code via SpecFlow AI.`,
    },
    servers: [
      { url: baseUrl, description: "Local development server" },
      { url: "https://api.example.com", description: "Production server placeholder" },
    ],
    paths,
    components: {
      ...(needsAuth
        ? {
            securitySchemes: {
              BearerAuth: {
                type: "http",
                scheme: "bearer",
                bearerFormat: "JWT",
              },
            },
          }
        : {}),
      schemas: {
        ErrorResponse: {
          type: "object",
          required: ["error"],
          properties: {
            error: { type: "string", example: "Invalid request payload" },
            code: { type: "string", example: "VALIDATION_ERROR" },
          },
        },
      },
    },
  };

  const specYaml = yaml.dump(specObject, {
    indent: 2,
    lineWidth: 100,
    noRefs: true,
  });

  return {
    json: specObject,
    yaml: specYaml,
  };
}

function buildResponses(ep) {
  const responses = {};
  const primary = ep.statusCodes[0] || (ep.method === "post" ? 201 : ep.method === "delete" ? 204 : 200);

  responses[String(primary)] = {
    description:
      primary === 201
        ? "Resource created successfully"
        : primary === 204
        ? "Operation succeeded with no content"
        : "Successful response",
    ...(primary !== 204
      ? {
          content: {
            "application/json": {
              schema: { type: "object" },
            },
          },
        }
      : {}),
  };

  if (["post", "put", "patch"].includes(ep.method)) {
    responses["400"] = {
      description: "Validation error — missing or malformed request body",
      content: {
        "application/json": {
          schema: { $ref: "#/components/schemas/ErrorResponse" },
        },
      },
    };
  }

  if (ep.requiresAuth) {
    responses["401"] = {
      description: "Unauthorized — missing or invalid Bearer token",
      content: {
        "application/json": {
          schema: { $ref: "#/components/schemas/ErrorResponse" },
        },
      },
    };
  }

  if (ep.requiresAdmin) {
    responses["403"] = {
      description: "Forbidden — insufficient role permissions",
      content: {
        "application/json": {
          schema: { $ref: "#/components/schemas/ErrorResponse" },
        },
      },
    };
  }

  if (ep.statusCodes.includes(404) || ep.pathParams.length > 0) {
    responses["404"] = {
      description: "Requested resource not found",
      content: {
        "application/json": {
          schema: { $ref: "#/components/schemas/ErrorResponse" },
        },
      },
    };
  }

  responses["500"] = {
    description: "Internal server error",
    content: {
      "application/json": {
        schema: { $ref: "#/components/schemas/ErrorResponse" },
      },
    },
  };

  return responses;
}
