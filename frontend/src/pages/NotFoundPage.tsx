import { Compass } from "lucide-react";
import { Link } from "react-router-dom";

import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { EmptyState } from "../components/ui/EmptyState";

export function NotFoundPage() {
  return (
    <Card>
      <EmptyState
        icon={Compass}
        title="Esta página no existe"
        message="Puede que el enlace esté mal o que la sección haya cambiado de nombre."
        action={
          <Link to="/">
            <Button>Volver al resumen</Button>
          </Link>
        }
      />
    </Card>
  );
}
