import { PLUGIN_ID } from './config';
import { KINDS } from './metrics';

const STRING_LIST = { type: 'array', items: { type: 'string' } };

/**
 * OpenAPI 3 description of the plugin's one route, which the server lists in its
 * API documentation. The row schema mirrors `DetectedRow`.
 */
export const OPEN_API_DOCUMENT = {
  openapi: '3.0.0',
  info: {
    title: 'Synthetic Values API',
    version: '1.1.0',
    description: 'Read-only route behind the Synthetic Values configuration panel.',
  },
  servers: [{ url: `/plugins/${PLUGIN_ID}` }],
  paths: {
    '/api/detected': {
      get: {
        summary: 'Multi-source paths and configured paths with at least one detected source.',
        responses: {
          '200': {
            description: 'The detected paths.',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['paths'],
                  properties: {
                    paths: { type: 'array', items: { $ref: '#/components/schemas/DetectedRow' } },
                  },
                },
              },
            },
          },
        },
      },
    },
  },
  components: {
    schemas: {
      DetectedRow: {
        type: 'object',
        required: [
          'path',
          'sources',
          'freshSources',
          'kind',
          'optedIn',
          'combinable',
          'recommended',
          'duplicateGroups',
        ],
        properties: {
          path: { type: 'string', description: 'Signal K path.' },
          sources: { ...STRING_LIST, description: 'Every source reporting the path.' },
          freshSources: {
            ...STRING_LIST,
            description:
              'Fresh sources before duplicate and outlier rejection. Empty for a path that is not configured.',
          },
          kind: { type: 'string', enum: [...KINDS, 'unknown'] },
          optedIn: { type: 'boolean', description: 'Whether the path is configured.' },
          combinable: { type: 'boolean', description: 'Whether the value can be averaged at all.' },
          recommended: { type: 'boolean', description: 'Whether averaging it is meaningful.' },
          duplicateGroups: {
            type: 'array',
            items: STRING_LIST,
            description: 'Groups of sources that look like one sensor under several names.',
          },
          outputSuppressed: {
            type: 'boolean',
            description: 'The last combination withheld output because the sources diverged.',
          },
          advisory: {
            type: 'string',
            description: 'Why the path is not combinable or not recommended.',
          },
        },
      },
    },
  },
};
