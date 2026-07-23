from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [('models_routing', '0004_routedefinition_constraints')]

    operations = [migrations.AddField(model_name='fielddefinition', name='indexed', field=models.BooleanField(default=False))]
