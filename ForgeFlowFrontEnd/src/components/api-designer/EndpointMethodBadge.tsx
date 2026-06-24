import type { HttpMethod } from '../../api/apiDesignerApi';

type EndpointMethodBadgeProps = {
  method: HttpMethod;
};

export function EndpointMethodBadge({ method }: EndpointMethodBadgeProps) {
  return <span className={`ff-api-method ff-api-method-${method.toLowerCase()}`}>{method}</span>;
}
