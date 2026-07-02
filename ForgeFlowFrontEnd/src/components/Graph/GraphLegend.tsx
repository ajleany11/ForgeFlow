type GraphLegendItem = {
  label: string;
  color?: string;
  abbreviation?: string;
};

type GraphLegendProps = {
  label: string;
  items: GraphLegendItem[];
};

export function GraphLegend({ label, items }: GraphLegendProps) {
  return (
    <div className="ff-graph-legend" aria-label={label}>
      {items.map((item) => (
        <span key={item.label}>
          {item.abbreviation ? (
            <strong>{item.abbreviation}</strong>
          ) : (
            <i style={{ backgroundColor: item.color }} aria-hidden="true" />
          )}
          {item.label}
        </span>
      ))}
    </div>
  );
}

export default GraphLegend;
