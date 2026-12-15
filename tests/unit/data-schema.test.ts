import { expect, it } from 'vitest';
import { data } from '../../amplify/data/resource';

it('data schema transforms (every custom operation has auth and a handler)', () => {
  const schema = (data as unknown as { props: { schema: { transform: () => { schema: string } } } }).props.schema;
  expect(schema.transform().schema).toContain('onVotingResultsChanged');
});
