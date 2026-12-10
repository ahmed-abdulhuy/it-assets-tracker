

from app.models import Employee


def create_employee(
    session,
    first_name="Ahmed",
    last_name="Test",
    **kwargs
):
    employee = Employee(
        first_name=first_name,
        last_name=last_name,
        **kwargs
    )

    session.add(employee)
    session.commit()
    session.refresh(employee)

    return employee