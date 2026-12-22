import TrainingStrip from "../components/ui/TrainingStrip";
import { getTrainingView } from "../lib/training/view";

export default async function Athletics() {
  const training = await getTrainingView();

  return (
    <section
      id="athletics"
      className="mx-auto max-w-5xl px-6 py-16 border-t border-white/10"
    >
      <h2 className="text-2xl font-semibold tracking-tight text-center">
        Athletics
      </h2>

      <TrainingStrip {...training} />

      <p className="mx-auto mt-6 max-w-3xl indent-8 text-neutral-300 leading-relaxed">
        I am a high-performance athlete aiming to compete at the international level. I have
        completed over 15 million meters on the indoor rower, plus 10 million on the water. I have
        rowed with Potomac Boat Club, Pocock Rowing Center, Central Pennsylvania Rowing
        Association, Bucknell University, and Seattle Scullers.
      </p>
    </section>
  );
}
