import { createLazyFileRoute } from '@tanstack/react-router';
import { ComplexDemo } from '../../components/examples/ComplexDemo';

export const Route = createLazyFileRoute('/examples/complex')({
  component: ComplexPage,
});

function ComplexPage() {
  return <ComplexDemo />;
}
