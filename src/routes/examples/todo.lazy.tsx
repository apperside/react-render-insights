import { createLazyFileRoute } from '@tanstack/react-router';
import { TodoDemo } from '../../components/examples/TodoDemo';

export const Route = createLazyFileRoute('/examples/todo')({
  component: TodoPage,
});

function TodoPage() {
  return <TodoDemo />;
}
