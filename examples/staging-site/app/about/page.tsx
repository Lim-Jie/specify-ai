import type { Metadata } from "next";
import Link from "next/link";

import { Vessel } from "@/components/vessel";

export const metadata: Metadata = { title: "About" };

export default function AboutPage() {
  return (
    <>
      <section className="about-intro">
        <div>
          <h1>Tanah means earth</h1>
          <p>
            Mei Lin and Hafiz started the studio in 2016 with one kick wheel and
            a borrowed kiln. There are four of us now, and two wheels that run
            on electricity.
          </p>
          <p>
            Most of our clay is dug in Perak. We mix it with sand so it can take
            a hot firing, then leave it under wet cloth for two weeks before
            anyone throws with it.
          </p>
        </div>
        <div className="about-drawing">
          <Vessel
            shape="moon-jar"
            glaze="white"
            title="A white moon jar, 28 cm tall"
          />
        </div>
      </section>

      <section className="section" aria-labelledby="making">
        <h2 id="making">How a mug gets made</h2>
        <ol className="making">
          <li>
            <h3>Thrown on Monday</h3>
            <p>
              400 g of clay for each mug. A good morning makes sixty. They dry
              overnight, upside down on a board.
            </p>
          </li>
          <li>
            <h3>Trimmed on Tuesday</h3>
            <p>
              The foot is cut and the handle joined on once the clay is firm
              enough to hold its shape.
            </p>
          </li>
          <li>
            <h3>Fired twice</h3>
            <p>
              Once to 1,000 degrees so it can be glazed, then to 1,240 degrees.
              The second firing takes a day, and two more to cool.
            </p>
          </li>
          <li>
            <h3>Checked by hand</h3>
            <p>
              About one in twelve has a crack or a bare patch. Those go on the
              seconds shelf in the studio at half price.
            </p>
          </li>
        </ol>
      </section>

      <div className="about-facts">
        <section id="visit" aria-labelledby="visit-heading">
          <h2 id="visit-heading">Visit</h2>
          <p>
            Lot 14, Jalan Kemuning Lama, 40460 Shah Alam. Open Thursday to
            Sunday, 10 am to 5 pm. There is parking in front, and the seconds
            shelf is by the door.
          </p>
        </section>
        <section id="care" aria-labelledby="care-heading">
          <h2 id="care-heading">Care</h2>
          <p>
            Cups, bowls and plates go in the dishwasher and the microwave. Let
            them come back to room temperature before you pour in anything hot.
          </p>
        </section>
        <section id="delivery" aria-labelledby="delivery-heading">
          <h2 id="delivery-heading">Delivery and breakages</h2>
          <p>
            We pack in shredded cardboard and send on Tuesdays and Fridays. If
            something arrives broken, email a photo within seven days and we
            will send another.
          </p>
        </section>
      </div>

      <section className="studio-note">
        <p>The December firing is in the shop now.</p>
        <Link href="/shop">See what came out</Link>
      </section>
    </>
  );
}
