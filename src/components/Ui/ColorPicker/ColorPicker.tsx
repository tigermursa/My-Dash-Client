import { useTheme } from "../../../contexts/ThemeContext";

const ColorPicker = () => {
  const colors = [
    "#00bfff", // Vibrant blue (sky blue)
    "#00efae", // Mint green
    "#ff6347", // Tomato (red-orange)
    "#32cd32", // Lime green
    "#ff1493", // Deep pink
    "#d4a700", // Bright yellow (yellow-gold)
    "#8a2be2", // Blue violet (adds a nice purple tone)
  ];
  const { primaryColor, setPrimaryColor } = useTheme();

  return (
    <div className="p-2">
      <h3 className="text-sm font-semibold mb-2 dark:text-white">
        Choose Theme Color
      </h3>
      <div className="flex flex-wrap gap-2.5">
        {colors.map((color) => {
          const isSelected =
            primaryColor.toLowerCase() === color.toLowerCase();
          return (
            <button
              key={color}
              type="button"
              aria-label={`Select theme color ${color}`}
              aria-pressed={isSelected}
              onClick={() => setPrimaryColor(color)}
              className={`w-6 h-6 lg:w-8 lg:h-8 rounded-full border-2 transition-transform hover:scale-110 ${
                isSelected
                  ? "ring-2 ring-offset-2 ring-gray-900 dark:ring-white dark:ring-offset-gray-900 scale-110 border-white"
                  : "border-transparent"
              }`}
              style={{ backgroundColor: color }}
            />
          );
        })}
      </div>
    </div>
  );
};

export default ColorPicker;
