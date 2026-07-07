interface Props {
  color?: string;
  height?: number;
  width?: number;
}

const SwitcherIcon = ({ color = '#004688', height = 15, width = 15 }: Props) => {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        marginLeft: 4.5,
        width: `${width}px`,
        height: `${height}px`,
        backgroundColor: color,
        borderRadius: '2px',
      }}
    />
  );
};

export default SwitcherIcon;
