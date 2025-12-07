import { createLazyFileRoute } from '@tanstack/react-router';
import { CounterDemo } from '../../components/examples/CounterDemo';

export const Route = createLazyFileRoute('/examples/counter')({
  component: CounterPage,
});

function CounterPage() {
  return <CounterDemo />;
}
