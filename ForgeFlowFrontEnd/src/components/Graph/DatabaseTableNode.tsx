import { memo, useEffect } from 'react';
import { Database, KeyRound } from 'lucide-react';
import { Handle, Position, useUpdateNodeInternals, type Node, type NodeProps } from '@xyflow/react';
import type { DatabaseErdNodeData } from '../../api/databaseErdApi';

export type DatabaseTableFlowNode = Node<
  DatabaseErdNodeData & Record<string, unknown>,
  'databaseTable'
>;

const sortedFields = (data: DatabaseErdNodeData) => [...data.fields]
  .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));

export const DatabaseTableNode = memo(function DatabaseTableNode({
  id,
  data,
  selected,
}: NodeProps<DatabaseTableFlowNode>) {
  const fields = sortedFields(data);
  const updateNodeInternals = useUpdateNodeInternals();
  const handleSignature = fields.map((field) => field.name).join('|');

  useEffect(() => {
    updateNodeInternals(id);
  }, [handleSignature, id, updateNodeInternals]);

  return (
    <article
      className={`ff-database-table ${selected ? 'selected' : ''}`}
      aria-label={`Inspect ${data.name}`}
    >
      <Handle id="target" type="target" position={Position.Left} isConnectable={false} />
      <Handle id="source" type="source" position={Position.Right} isConnectable={false} />
      <header>
        <span className="ff-database-table-icon" aria-hidden="true"><Database size={17} /></span>
        <span>{data.app_label}</span>
        <strong>{data.name}</strong>
        {data.description ? <p>{data.description}</p> : null}
      </header>
      <div className="ff-database-fields">
        {fields.length > 0 ? fields.map((field) => {
          const isPrimaryKey = field.name === 'id';
          return (
            <div className={isPrimaryKey ? 'primary-key' : ''} key={field.id}>
              <Handle
                id={`target:${field.name}`}
                type="target"
                position={Position.Left}
                isConnectable={false}
              />
              <span className="ff-database-field-name">
                {isPrimaryKey ? <KeyRound size={12} aria-hidden="true" /> : null}
                <strong>{field.name}</strong>
              </span>
              <span className="ff-database-field-badges">
                {isPrimaryKey ? <b>PK</b> : null}
                {field.required ? <b>REQ</b> : null}
                {field.unique ? <b>UNIQUE</b> : null}
              </span>
              <em>{field.field_type_display || field.field_type}</em>
              <Handle
                id={`source:${field.name}`}
                type="source"
                position={Position.Right}
                isConnectable={false}
              />
            </div>
          );
        }) : <div className="ff-database-no-fields">No fields defined</div>}
      </div>
    </article>
  );
});

export default DatabaseTableNode;
